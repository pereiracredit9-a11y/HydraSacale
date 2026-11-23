export function modoUsuario(user){return user?.app_metadata?.modo==="hot"?"hot":"normal";}
export function usuarioLocal(env=process.env){return{id:"local",app_metadata:{modo:env.VERCEL!=="1"&&env.ESTUDIO_DEV_HOT==="1"?"hot":"normal"}};}
export function exigirHot(user){if(modoUsuario(user)!=="hot")throw Object.assign(Error("Hydra Priv está disponível somente para contas no modo Hot."),{status:403});}
