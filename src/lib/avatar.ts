// Profile photos live in the public "avatars" bucket (migration first_login_avatars);
// profiles.avatar_url holds the path inside it ("<person id>/<random>.webp").
export function avatarUrl(path: string | null | undefined) {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}

/** A profile row (full_name, avatar_url) as a face for `Initials` / `Stack`. */
export function face(
  p: { full_name: string | null; avatar_url: string | null } | null | undefined,
) {
  return { name: p?.full_name || "—", src: avatarUrl(p?.avatar_url) };
}
