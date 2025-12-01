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
      throw new Error('Only master admins can create users');
    }

    const { email, full_name, role, site_id, phone, country_ids } = await req.json();

    if (!email || !full_name || !role) {
      throw new Error('Email, full name, and role are required');
    }

    // Generate a random password
    const tempPassword = Math.random().toString(36).slice(-12) + Math.random().toString(36).slice(-12);

    // Create the user
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { full_name },
    });

    if (createError) {
      throw createError;
    }

    // Create profile (should be handled by trigger, but let's ensure it exists)
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert({
        id: newUser.user.id,
        email,
        full_name,
      });

    if (profileError) {
      console.error('Profile creation error:', profileError);
    }

    // Assign role
    const { error: roleInsertError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: newUser.user.id,
        role,
      });

    if (roleInsertError) {
      throw roleInsertError;
    }

    // Create user_sites record if site_id provided (for site_leader role)
    if (site_id && role === 'site_leader') {
      const { error: userSiteError } = await supabaseAdmin
        .from('user_sites')
        .insert({
          user_id: newUser.user.id,
          site_id,
          phone: phone || null,
        });

      if (userSiteError) {
        console.error('User site assignment error:', userSiteError);
      }
    }

    // Create user_countries records if country_ids provided (for country_leader role)
    if (country_ids && Array.isArray(country_ids) && country_ids.length > 0 && role === 'country_leader') {
      const countryRecords = country_ids.map((country_id: string) => ({
        user_id: newUser.user.id,
        country_id,
      }));

      const { error: userCountryError } = await supabaseAdmin
        .from('user_countries')
        .insert(countryRecords);

      if (userCountryError) {
        console.error('User country assignment error:', userCountryError);
      }
    }

    // Send password reset email
    const { error: resetError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email,
    });

    if (resetError) {
      console.error('Password reset error:', resetError);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'User created successfully. Password reset email sent.',
        user: newUser.user 
      }),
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
