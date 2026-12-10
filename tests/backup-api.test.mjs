import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND' && s.startsWith('.') && !/\\.[cm]?[jt]s$/.test(s))return n(s+'.ts',c);throw e}}`));
const handler = (await import('../api/internal/backup.ts')).default;
const res = () => ({code:0,body:null,setHeader(){},status(n){this.code=n;return this;},json(b){this.body=b;return this;}});
test('[R-013] exportador recusa acesso sem chave e fica desligado até a validação real', async () => {
  const original = {...process.env};
  try {
    delete process.env.CRON_SECRET;
    process.env.N8N_EMAIL_WEBHOOK_SECRET='ficticio';
    delete process.env.BACKUP_ENABLED;
    let r=res();await handler({method:'DELETE'},r);assert.equal(r.code,405);
    r=res();await handler({method:'GET',headers:{}},r);assert.equal(r.code,401);
    r=res();await handler({method:'GET',headers:{'x-webhook-secret':'ficticio'}},r);
    assert.equal(r.code,503);assert.equal(r.body.error,'BACKUP_AGUARDANDO_VALIDACAO');
    process.env.BACKUP_ENABLED='true';delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    r=res();await handler({method:'GET',headers:{'x-webhook-secret':'ficticio'}},r);
    assert.equal(r.code,503);assert.equal(r.body.error,'BACKUP_FALHOU');
    assert.doesNotMatch(JSON.stringify(r.body),/ficticio|SUPABASE_SERVICE_ROLE_KEY/);
  } finally {
    for(const key of Object.keys(process.env))if(!(key in original))delete process.env[key];
    Object.assign(process.env,original);
  }
});
