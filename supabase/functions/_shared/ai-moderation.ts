// Where AI moderation goes. The provider comes with Squad part 2. Until then everything passes, marked so that part 2
// can go back over it: posts and comments stay 'basic' and photos stay 'unchecked'.

export type AiVerdict = { ok: boolean; mark: string };

export async function checkTextWithAi(_text: string): Promise<AiVerdict> {
  return { ok: true, mark: "basic" };
}

export async function checkImageWithAi(_jpeg: Uint8Array): Promise<AiVerdict> {
  return { ok: true, mark: "unchecked" };
}
