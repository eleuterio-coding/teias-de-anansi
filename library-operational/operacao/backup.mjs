// Backup lógico do laboratório, em diretório externo confiável; nunca via HTTP.
import {realpathSync,lstatSync,writeFileSync,readFileSync,linkSync,rmSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
const max=64*1024*1024;
function base(diretorio){const dir=realpathSync(resolve(diretorio)),cwd=process.cwd();if(dir===cwd||dir.startsWith(cwd+sep)||!lstatSync(dir).isDirectory())throw Error('Diretório de backup isolado obrigatório');return dir}
function gravar(diretorio,backup){
 const dir=base(diretorio),dest=join(dir,'backup.json'),temp=join(dir,'.backup-'+randomUUID()),bytes=Buffer.from(JSON.stringify(backup));
 if(bytes.length>max)throw Error('Limite de backup');
 try{writeFileSync(temp,bytes,{flag:'wx',mode:0o600,flush:true});linkSync(temp,dest);const fd=openSync(dir,'r');try{fsyncSync(fd)}finally{closeSync(fd)}}
 finally{rmSync(temp,{force:true})}
 return dest;
}
export function gravarBackupFixture(diretorio,storage){return gravar(diretorio,storage.backup())}
export async function gravarBackupFirebaseFixture(diretorio,storage){return gravar(diretorio,await storage.backup())}
export function lerBackupFixture(diretorio){
 const path=join(base(diretorio),'backup.json'),s=lstatSync(path);if(!s.isFile()||s.size>max)throw Error('Arquivo de backup inválido');return JSON.parse(readFileSync(path,'utf8'));
}
