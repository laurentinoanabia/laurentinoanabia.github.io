import { beforeEach, describe, expect, it, vi } from "vitest";

const banco: Record<string, Record<string, unknown>[]> = {};
let desfazer: (() => Promise<unknown>) | undefined;
let falharLeitura = false;
vi.mock("../componentes/Recado", () => ({ recado: (_: string, f?: () => Promise<unknown>) => { desfazer = f; } }));
vi.mock("../lib/dados", () => ({
  notificar() {},
  lerOnde: async (t: string, c: string, v: string) => {
    if (falharLeitura) throw new Error("sem rede");
    return (banco[t] ?? []).filter((x) => x[c] === v).map((x) => ({ ...x }));
  },
  // Imita o banco: apaga em cascata as avaliações e solta as tarefas da disciplina.
  apagarOnde: async () => { throw new Error("só a prévia usa"); },
  apagar: async (t: string, id: string) => {
    banco[t] = banco[t].filter((x) => x.id !== id);
    if (t === "knowledge_notes") banco.knowledge_note_tags = banco.knowledge_note_tags.filter((x) => x.note_id !== id);
    if (t === "academic_subjects") {
      banco.academic_assessments = banco.academic_assessments.filter((x) => x.subject_id !== id);
      banco.tasks.forEach((x) => { if (x.subject_id === id) x.subject_id = null; });
    }
  },
  criarVarias: async (t: string, l: Record<string, unknown>[]) => { (banco[t] ??= []).push(...l); },
  atualizar: async (t: string, id: string, c: object) => { Object.assign(banco[t].find((x) => x.id === id)!, c); },
}));
import { apagarComVolta } from "../lib/lixeira";

beforeEach(() => {
  desfazer = undefined; falharLeitura = false;
  banco.academic_subjects = [{ id: "d1", name: "Macro", legacy_id: "x/y" }, { id: "d2", name: "Micro" }];
  banco.academic_assessments = [{ id: "a1", subject_id: "d1", grade: 8 }, { id: "a2", subject_id: "d2" }];
  banco.tasks = [{ id: "t1", subject_id: "d1" }, { id: "t2", subject_id: null }];
});

describe("apagar com desfazer", () => {
  it("devolve a disciplina inteira: campos, avaliações e tarefas ligadas", async () => {
    const antes = structuredClone(banco);
    await apagarComVolta("academic_subjects", "d1", "apagada");
    expect(banco.academic_subjects).toHaveLength(1);
    expect(banco.academic_assessments).toHaveLength(1);
    expect(banco.tasks[0].subject_id).toBeNull();
    await desfazer!();
    const ord = (t: string) => [...banco[t]].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    for (const t of ["academic_subjects", "academic_assessments", "tasks"]) expect(ord(t)).toEqual(antes[t]);
  });
  it("devolve a nota com as etiquetas, que não têm id próprio", async () => {
    banco.knowledge_notes = [{ id: "n1", title: "Ideia" }];
    banco.knowledge_note_tags = [{ note_id: "n1", tag_id: "e1" }, { note_id: "n2", tag_id: "e1" }];
    await apagarComVolta("knowledge_notes", "n1", "apagada");
    expect(banco.knowledge_note_tags).toEqual([{ note_id: "n2", tag_id: "e1" }]);
    await desfazer!();
    expect(banco.knowledge_note_tags).toContainEqual({ note_id: "n1", tag_id: "e1" });
    expect(banco.knowledge_notes).toHaveLength(1);
  });
  it("não apaga nada se não conseguir ler antes", async () => {
    falharLeitura = true;
    await expect(apagarComVolta("academic_subjects", "d1", "x")).rejects.toThrow("sem rede");
    expect(banco.academic_subjects).toHaveLength(2);
    expect(desfazer).toBeUndefined();
  });
});
