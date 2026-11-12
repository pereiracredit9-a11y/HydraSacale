import {promises as fs} from "node:fs";
import {zipArquivos} from "./zip.mjs";
export async function gerarKitPerfil(){const nomes=["importador.py","interface.html","requirements.txt","Preparar-Importador.bat","Iniciar-Importador.bat","Entrar-no-Instagram.bat","LEIA-ME.txt"];return zipArquivos(await Promise.all(nomes.map(async n=>[n,await fs.readFile(new URL("../companion-perfil/"+n,import.meta.url))])));}
