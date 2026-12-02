// Cliente administrativo exclusivo do backend; nunca usar no frontend.
export class InstagramStore {
  constructor(client) { this.client = client; }
  async result(query) {
    const { data, error } = await query;
    if (error) throw Object.assign(new Error('instagram_storage_unavailable'), { code: 'storage' });
    return data;
  }
  async putState(row) { await this.result(this.client.from('instagram_oauth_states').insert(row)); }
  async consumeState(hash) {
    return (await this.result(this.client.rpc('consume_instagram_oauth_state', { p_hash: hash })))?.[0] || null;
  }
  async save(row) {
    return this.result(this.client.from('instagram_connections').upsert(row, { onConflict: 'usuario_id,instagram_user_id' }).select('id').single());
  }
  async list(owner) {
    return await this.result(this.client.from('instagram_connections').select('id,instagram_user_id,username,name,profile_picture_url,account_type,permissions,expires_at,status,webhook_status,token_issued_at').eq('usuario_id', owner).neq('status', 'disconnected').order('updated_at', { ascending: false })) || [];
  }
  async get(owner, id) {
    return this.result(this.client.from('instagram_connections').select('*').eq('usuario_id', owner).eq('id', id).maybeSingle());
  }
  async update(owner, id, changes, expectedToken) {
    let query = this.client.from('instagram_connections').update({ ...changes, updated_at: new Date().toISOString() }).eq('usuario_id', owner).eq('id', id);
    if (expectedToken !== undefined) query = query.eq('status', 'connected').eq('token_ciphertext', expectedToken);
    await this.result(query);
  }
  async due() {
    return await this.result(this.client.from('instagram_connections').select('*').eq('status', 'connected').lt('expires_at', new Date(Date.now() + 14 * 86400000).toISOString())) || [];
  }
  async owners() { return [...new Set((await this.result(this.client.from('instagram_connections').select('usuario_id').eq('status', 'connected')) || []).map(r => r.usuario_id))]; }
  async destinations(instagramId) { return await this.result(this.client.from('instagram_connections').select('id,usuario_id').eq('instagram_user_id', instagramId).eq('status', 'connected')) || []; }
}
