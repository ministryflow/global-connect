-- Add image_url column to groups table
ALTER TABLE public.groups 
ADD COLUMN image_url text;

-- Add comment for documentation
COMMENT ON COLUMN public.groups.image_url IS 'URL of the group profile image';

-- Create storage bucket for group images
INSERT INTO storage.buckets (id, name, public) 
VALUES ('group-images', 'group-images', true);

-- Create RLS policies for group-images bucket
CREATE POLICY "Group images are publicly accessible" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'group-images');

CREATE POLICY "Authenticated users can upload group images" 
ON storage.objects 
FOR INSERT 
WITH CHECK (
  bucket_id = 'group-images' 
  AND auth.role() = 'authenticated'
);

CREATE POLICY "Authenticated users can update group images" 
ON storage.objects 
FOR UPDATE 
USING (
  bucket_id = 'group-images' 
  AND auth.role() = 'authenticated'
);

CREATE POLICY "Authenticated users can delete group images" 
ON storage.objects 
FOR DELETE 
USING (
  bucket_id = 'group-images' 
  AND auth.role() = 'authenticated'
);