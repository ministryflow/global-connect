-- Create attendance table
CREATE TABLE public.attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'excused')),
  notes text,
  recorded_by uuid REFERENCES auth.users(id),
  recorded_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(event_id, person_id)
);

-- Enable RLS
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- RLS Policies for attendance
CREATE POLICY "Users can view attendance based on group access"
ON public.attendance
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = attendance.event_id
    AND user_has_group_access(auth.uid(), e.group_id)
  )
);

CREATE POLICY "Admins and leaders can manage attendance"
ON public.attendance
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = attendance.event_id
    AND (
      has_role(auth.uid(), 'master_admin'::app_role) OR
      has_role(auth.uid(), 'country_leader'::app_role) OR
      has_role(auth.uid(), 'site_leader'::app_role) OR
      -- Group leaders can also take attendance
      EXISTS (
        SELECT 1 FROM public.person_groups pg
        JOIN public.people p ON pg.person_id = p.id
        WHERE pg.group_id = e.group_id
        AND p.user_id = auth.uid()
        AND pg.role = 'leader'
      )
    )
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_attendance_updated_at
BEFORE UPDATE ON public.attendance
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster queries
CREATE INDEX idx_attendance_event_id ON public.attendance(event_id);
CREATE INDEX idx_attendance_person_id ON public.attendance(person_id);

-- Add comment
COMMENT ON TABLE public.attendance IS 'Tracks member attendance for events';