import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface AttendanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  groupId: string;
}

export const AttendanceDialog = ({ 
  open, 
  onOpenChange, 
  eventId, 
  eventTitle,
  eventDate,
  groupId 
}: AttendanceDialogProps) => {
  const queryClient = useQueryClient();
  const [attendance, setAttendance] = useState<Record<string, 'present' | 'absent' | 'excused'>>({});

  // Fetch group members
  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ['group-members', groupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('person_groups')
        .select(`
          person_id,
          people (
            id,
            first_name,
            last_name,
            photo_url
          )
        `)
        .eq('group_id', groupId);
      
      if (error) throw error;
      return data;
    },
    enabled: open && !!groupId,
  });

  // Fetch existing attendance records
  const { data: existingAttendance } = useQuery({
    queryKey: ['event-attendance', eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attendance')
        .select('*')
        .eq('event_id', eventId);
      
      if (error) throw error;
      return data;
    },
    enabled: open && !!eventId,
  });

  // Initialize attendance state from existing records
  useEffect(() => {
    if (existingAttendance && members) {
      const attendanceMap: Record<string, 'present' | 'absent' | 'excused'> = {};
      
      members.forEach(m => {
        const existing = existingAttendance.find(a => a.person_id === m.person_id);
        attendanceMap[m.person_id] = (existing?.status as 'present' | 'absent' | 'excused') || 'absent';
      });
      
      setAttendance(attendanceMap);
    } else if (members && !existingAttendance?.length) {
      // Default all to absent if no records exist
      const attendanceMap: Record<string, 'present' | 'absent' | 'excused'> = {};
      members.forEach(m => {
        attendanceMap[m.person_id] = 'absent';
      });
      setAttendance(attendanceMap);
    }
  }, [existingAttendance, members]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const records = Object.entries(attendance).map(([person_id, status]) => ({
        event_id: eventId,
        person_id,
        status,
      }));

      // Upsert attendance records
      const { error } = await supabase
        .from('attendance')
        .upsert(records, { onConflict: 'event_id,person_id' });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-attendance', eventId] });
      queryClient.invalidateQueries({ queryKey: ['attendance-report', groupId] });
      queryClient.invalidateQueries({ queryKey: ['all-event-attendance', groupId] });
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] });
      toast.success('Attendance saved successfully');
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error('Failed to save attendance: ' + error.message);
    },
  });

  const toggleAttendance = (personId: string) => {
    setAttendance(prev => ({
      ...prev,
      [personId]: prev[personId] === 'present' ? 'absent' : 'present',
    }));
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  const presentCount = Object.values(attendance).filter(s => s === 'present').length;
  const totalCount = members?.length || 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            <div className="space-y-1">
              <div className="text-xl font-bold">{eventTitle}</div>
              <div className="text-sm text-muted-foreground font-normal">
                {format(new Date(eventDate), 'MMMM d, yyyy')}
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>

        {membersLoading ? (
          <div className="py-8 text-center text-muted-foreground">Loading members...</div>
        ) : (
          <>
            <div className="space-y-2">
              {members?.map((member) => {
                const person = member.people;
                if (!person) return null;

                return (
                  <div
                    key={member.person_id}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => toggleAttendance(member.person_id)}
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={attendance[member.person_id] === 'present'}
                        onCheckedChange={() => toggleAttendance(member.person_id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={person.photo_url || undefined} />
                        <AvatarFallback>
                          {getInitials(person.first_name, person.last_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">
                          {person.first_name} {person.last_name}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {attendance[member.person_id] === 'present' ? 'Present' : 'Absent'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t">
              <div className="text-sm text-muted-foreground">
                {presentCount} of {totalCount} present
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Saving...' : 'Save Attendance'}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};