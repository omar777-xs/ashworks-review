"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { setAvatar } from "./actions";

const SIZE = 512;

/** Square-crops and shrinks the chosen picture to 512 px WebP (JPEG where WebP is not available). */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  const toBlob = (type: string) =>
    new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  const webp = await toBlob("image/webp");
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("no image");
  return { blob: jpeg, ext: "jpg" };
}

/** Choose, replace or remove your own photo (migration first_login_avatars). */
export function AvatarUpload({
  userId,
  hasPhoto,
}: {
  userId: string;
  hasPhoto: boolean;
}) {
  const t = useTranslations("Profile");
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  function upload(file: File) {
    setFailed(false);
    start(async () => {
      try {
        const { blob, ext } = await shrink(file);
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await createClient()
          .storage.from("avatars")
          .upload(path, blob, {
            contentType: blob.type,
            cacheControl: "31536000",
          });
        if (error) throw error;
        const result = await setAvatar(path);
        if (result.error) throw new Error(result.error);
      } catch {
        setFailed(true);
      }
    });
  }

  function remove() {
    setFailed(false);
    start(async () => {
      const result = await setAvatar(null);
      if (result.error) setFailed(true);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={t("photoChoose")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        {pending
          ? t("photoSaving")
          : hasPhoto
            ? t("photoChange")
            : t("photoChoose")}
      </Button>
      {hasPhoto && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={remove}
        >
          {t("photoRemove")}
        </Button>
      )}
      {failed && (
        <p role="alert" className="text-destructive w-full text-sm">
          {t("photoFailed")}
        </p>
      )}
    </div>
  );
}
