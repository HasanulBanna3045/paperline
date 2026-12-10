import type { Document } from "@/db/schema";

/** Strip the base64 payload + normalise dates before a row leaves the server. */
export function publicDoc(d: Document) {
  const { fileData: _f, extractedText: _x, ...rest } = d;
  return {
    ...rest,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

export type DocMeta = ReturnType<typeof publicDoc>;

export function publicDocs(list: Document[]) {
  return list.map(publicDoc);
}
