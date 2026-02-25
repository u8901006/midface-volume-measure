const SupabaseClient = {
  client: null,
  isInitialized: false,
  DEFAULT_METRICS_VERSION: 3,
  SUPABASE_URL: null,
  SUPABASE_ANON_KEY: null,

  async init() {
    this.SUPABASE_URL = window.SUPABASE_URL || null;
    this.SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || null;

    if (!this.SUPABASE_URL || !this.SUPABASE_ANON_KEY) {
      console.log('Supabase not configured - running in local-only mode');
      return false;
    }

    try {
      const { createClient } = window.supabase;
      this.client = createClient(this.SUPABASE_URL, this.SUPABASE_ANON_KEY);
      this.isInitialized = true;
      
      this.client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN') {
          window.dispatchEvent(new CustomEvent('supabase:signedin', { detail: session }));
        } else if (event === 'SIGNED_OUT') {
          window.dispatchEvent(new CustomEvent('supabase:signedout'));
        }
      });

      return true;
    } catch (error) {
      console.error('Supabase init failed:', error);
      return false;
    }
  },

  isConfigured() {
    return this.isInitialized && this.client !== null;
  },

  getCurrentUser() {
    if (!this.client) return null;
    return this.client.auth.getUser();
  },

  getSession() {
    if (!this.client) return null;
    return this.client.auth.getSession();
  },

  async signUp(email, password) {
    if (!this.client) throw new Error('Supabase not configured');
    
    const { data, error } = await this.client.auth.signUp({
      email,
      password
    });

    if (error) throw error;
    return data;
  },

  async signIn(email, password) {
    if (!this.client) throw new Error('Supabase not configured');
    
    const { data, error } = await this.client.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    return data;
  },

  async signInWithGoogle() {
    if (!this.client) throw new Error('Supabase not configured');
    
    const { data, error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) throw error;
    return data;
  },

  async signOut() {
    if (!this.client) return;
    
    const { error } = await this.client.auth.signOut();
    if (error) throw error;
  },

  async uploadImage(blob, filename) {
    if (!this.client) throw new Error('Supabase not configured');

    const user = (await this.getCurrentUser()).data.user;
    if (!user) throw new Error('Not authenticated');

    const filePath = `${user.id}/${filename}`;
    
    const { data, error } = await this.client.storage
      .from('measurements')
      .upload(filePath, blob, {
        contentType: 'image/jpeg',
        upsert: true
      });

    if (error) throw error;

    const { data: urlData } = this.client.storage
      .from('measurements')
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  },

  async saveMeasurement(measurement) {
    if (!this.client) throw new Error('Supabase not configured');

    const user = (await this.getCurrentUser()).data.user;
    if (!user) throw new Error('Not authenticated');

    const metricsPayload = {
      ...(measurement.metrics || {})
    };

    if (!Number.isFinite(metricsPayload.version)) {
      if (Number.isFinite(measurement.metricsVersion)) {
        metricsPayload.version = measurement.metricsVersion;
      } else {
        metricsPayload.version = this.DEFAULT_METRICS_VERSION;
      }
    }

    const { data, error } = await this.client
      .from('measurements')
      .insert({
        user_id: user.id,
        timestamp: new Date(measurement.timestamp).toISOString(),
        metrics: metricsPayload,
        pose: measurement.pose,
        is_baseline: measurement.isBaseline || false
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getMeasurements() {
    if (!this.client) throw new Error('Supabase not configured');

    const user = (await this.getCurrentUser()).data.user;
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await this.client
      .from('measurements')
      .select('*')
      .eq('user_id', user.id)
      .order('timestamp', { ascending: true });

    if (error) throw error;
    return data;
  },

  async deleteMeasurement(id) {
    if (!this.client) throw new Error('Supabase not configured');

    const user = (await this.getCurrentUser()).data.user;
    if (!user) throw new Error('Not authenticated');

    const { error } = await this.client
      .from('measurements')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) throw error;
  },

  async clearAllMeasurements() {
    if (!this.client) throw new Error('Supabase not configured');

    const user = (await this.getCurrentUser()).data.user;
    if (!user) throw new Error('Not authenticated');

    const { error } = await this.client
      .from('measurements')
      .delete()
      .eq('user_id', user.id);

    if (error) throw error;
  },

  async setBaselineCloud(measurementId) {
    if (!this.client) throw new Error('Supabase not configured');

    const user = (await this.getCurrentUser()).data.user;
    if (!user) throw new Error('Not authenticated');

    await this.client
      .from('measurements')
      .update({ is_baseline: false })
      .eq('user_id', user.id);

    const { error } = await this.client
      .from('measurements')
      .update({ is_baseline: true })
      .eq('id', measurementId)
      .eq('user_id', user.id);

    if (error) throw error;
  }
};
