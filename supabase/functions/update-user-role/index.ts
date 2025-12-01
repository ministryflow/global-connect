import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Verify the requesting user is a master_admin
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if user has master_admin role
    const { data: roleData, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'master_admin')
      .maybeSingle();

    if (roleError || !roleData) {
      throw new Error('Only master admins can update user roles');
    }

    const { user_id, new_role, site_id, phone, country_ids } = await req.json();

    if (!user_id || !new_role) {
      throw new Error('User ID and new role are required');
    }

    // Update the role
    const { error: updateError } = await supabaseAdmin
      .from('user_roles')
      .update({ role: new_role })
      .eq('user_id', user_id);

    if (updateError) {
      throw updateError;
    }

    // Handle user_sites assignment for site_leader role
    if (site_id && new_role === 'site_leader') {
      // Upsert user_sites record
      const { error: userSiteError } = await supabaseAdmin
        .from('user_sites')
        .upsert({
          user_id,
          site_id,
          phone: phone || null,
        }, {
          onConflict: 'user_id,site_id'
        });

      if (userSiteError) {
        console.error('User site assignment error:', userSiteError);
      }
    } else if (new_role !== 'site_leader') {
      // Remove user_sites records if role changed away from site_leader
      const { error: deleteError } = await supabaseAdmin
        .from('user_sites')
        .delete()
        .eq('user_id', user_id);

      if (deleteError) {
        console.error('User site removal error:', deleteError);
      }
    }

    // Handle user_countries assignment for country_leader role
    if (country_ids && Array.isArray(country_ids) && new_role === 'country_leader') {
      // First, delete existing country assignments
      const { error: deleteError } = await supabaseAdmin
        .from('user_countries')
        .delete()
        .eq('user_id', user_id);

      if (deleteError) {
        console.error('User country removal error:', deleteError);
      }

      // Then, insert new country assignments
      if (country_ids.length > 0) {
        const countryRecords = country_ids.map((country_id: string) => ({
          user_id,
          country_id,
        }));

        const { error: userCountryError } = await supabaseAdmin
          .from('user_countries')
          .insert(countryRecords);

        if (userCountryError) {
          console.error('User country assignment error:', userCountryError);
        }
      }
    } else if (new_role !== 'country_leader') {
      // Remove user_countries records if role changed away from country_leader
      const { error: deleteError } = await supabaseAdmin
        .from('user_countries')
        .delete()
        .eq('user_id', user_id);

      if (deleteError) {
        console.error('User country removal error:', deleteError);
      }
    }

    return new Response(
      JSON.stringify({ success: true, message: 'User role updated successfully' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});
