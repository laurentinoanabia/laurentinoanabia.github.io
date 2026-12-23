import { apagar, criar } from "./dados";
import { supabase } from "./supabase";
import type { Anexo } from "./tipos";

/* Arquivos no bucket privado "anexos", sempre dentro da pasta da dona (<user_id>/...), com uma linha em `attachments`. */
const MAX = 10 * 1024 * 1024;
const TIPOS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
export const ACEITA = Object.keys(TIPOS).join(",");

export function conferirArquivo(f: { type: string; size: number }): string | null {
  if (!TIPOS[f.type]) return "Envie um PDF ou uma imagem.";
  return f.size > MAX ? "O arquivo passa de 10 MB." : null;
}

export async function enviarArquivo(entity: string, entity_id: string, f: File): Promise<void> {
  const problema = conferirArquivo(f);
  if (problema) throw new Error(problema);
  const uid = (await supabase!.auth.getSession()).data.session?.user.id;
  if (!uid) throw new Error("Entre de novo para enviar o arquivo.");
  const caminho = `${uid}/${entity}/${entity_id}/${crypto.randomUUID()}.${TIPOS[f.type]}`;
  const { error } = await supabase!.storage.from("anexos").upload(caminho, f, { contentType: f.type, upsert: false });
  if (error) throw new Error(`Não consegui enviar o arquivo: ${error.message}`);
  try {
    await criar("attachments", { entity, entity_id, storage_path: caminho, file_name: f.name, mime_type: f.type, size_bytes: f.size });
  } catch (e) { await supabase!.storage.from("anexos").remove([caminho]); throw e; } // sem a linha, o arquivo ficaria perdido
}

/** Endereço temporário (10 minutos) para abrir o arquivo. */
export async function linkArquivo(a: Anexo): Promise<string> {
  const { data, error } = await supabase!.storage.from("anexos").createSignedUrl(a.storage_path, 600);
  if (error) throw new Error(`Não consegui abrir o arquivo: ${error.message}`);
  return data.signedUrl;
}

export async function removerArquivo(a: Anexo): Promise<void> {
  const { error } = await supabase!.storage.from("anexos").remove([a.storage_path]);
  if (error) throw new Error(`Não consegui remover o arquivo: ${error.message}`);
  await apagar("attachments", a.id);
}
