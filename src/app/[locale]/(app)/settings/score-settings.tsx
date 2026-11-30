import { getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import {
  addRank,
  addTaskType,
  deleteRank,
  saveRank,
  saveRules,
  saveTaskType,
} from "./actions";
import { SCORE_RULES } from "./constants";

const row = "flex flex-wrap items-center gap-2";
const small = "h-9 w-24 rounded-full px-3.5";
const name = "h-9 w-32 rounded-full px-3.5";
const card = "bg-card flex flex-col gap-3 rounded-2xl border p-5";

/** Owners only: task type points, deduction and quality numbers, and the ranks. Changes apply to points earned from now on. */
export async function ScoreSettings({
  locale,
  rankError,
}: {
  locale: string;
  rankError: boolean;
}) {
  const supabase = await createClient();
  const [t, types, rules, ranks] = await Promise.all([
    getTranslations("Score.settings"),
    supabase
      .from("task_types")
      .select("id, name_ar, name_en, points, is_active")
      .order("sort")
      .limit(50),
    supabase.from("score_rules").select("key, value").limit(50),
    supabase
      .from("rank_levels")
      .select("id, name_ar, name_en, min_points")
      .order("min_points")
      .limit(50),
  ]);
  const value = new Map(
    (ok(rules).data ?? []).map((r) => [r.key, String(r.value)]),
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-medium">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">{t("hint")}</p>
      </div>

      <section className={card}>
        <h3 className="font-semibold">{t("types")}</h3>
        {ok(types).data?.map((x) => (
          <form key={x.id} action={saveTaskType} className={row}>
            <input type="hidden" name="id" value={x.id} />
            <Input
              name="name_ar"
              defaultValue={x.name_ar}
              required
              maxLength={40}
              aria-label={t("nameAr")}
              className={name}
            />
            <Input
              name="name_en"
              defaultValue={x.name_en}
              required
              maxLength={40}
              aria-label={t("nameEn")}
              dir="ltr"
              className={name}
            />
            <Input
              name="points"
              type="number"
              step="0.5"
              min="0.5"
              max="99"
              defaultValue={x.points}
              required
              aria-label={t("points")}
              dir="ltr"
              className={small}
            />
            <label className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                name="active"
                defaultChecked={x.is_active}
              />
              {t("active")}
            </label>
            <Button type="submit" variant="outline" size="pill-sm">
              {t("save")}
            </Button>
          </form>
        ))}
        <form action={addTaskType} className={row}>
          <Input
            name="name_ar"
            required
            maxLength={40}
            placeholder={t("nameAr")}
            aria-label={t("nameAr")}
            className={name}
          />
          <Input
            name="name_en"
            required
            maxLength={40}
            placeholder={t("nameEn")}
            aria-label={t("nameEn")}
            dir="ltr"
            className={name}
          />
          <Input
            name="points"
            type="number"
            step="0.5"
            min="0.5"
            max="99"
            required
            placeholder={t("points")}
            aria-label={t("points")}
            dir="ltr"
            className={small}
          />
          <Button type="submit" size="pill-sm">
            {t("add")}
          </Button>
        </form>
      </section>

      <form action={saveRules} className={card}>
        <h3 className="font-semibold">{t("rules")}</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {SCORE_RULES.map((key) => (
            <label
              key={key}
              className="flex items-center justify-between gap-2 text-sm"
            >
              {t(`rule.${key}`)}
              <Input
                name={key}
                type="number"
                step="0.05"
                min="-99"
                max="99"
                defaultValue={value.get(key) ?? "0"}
                required
                dir="ltr"
                className={small}
              />
            </label>
          ))}
        </div>
        <Button
          type="submit"
          variant="outline"
          size="pill-sm"
          className="self-start"
        >
          {t("save")}
        </Button>
      </form>

      <section className={card}>
        <h3 className="font-semibold">{t("ranks")}</h3>
        {rankError && (
          <p role="alert" className="text-destructive text-sm">
            {t("rankTaken")}
          </p>
        )}
        {ok(ranks).data?.map((x) => (
          <div key={x.id} className={row}>
            <form action={saveRank} className={row}>
              <input type="hidden" name="id" value={x.id} />
              <input type="hidden" name="locale" value={locale} />
              <Input
                name="name_ar"
                defaultValue={x.name_ar}
                required
                maxLength={40}
                aria-label={t("nameAr")}
                className={name}
              />
              <Input
                name="name_en"
                defaultValue={x.name_en}
                required
                maxLength={40}
                aria-label={t("nameEn")}
                dir="ltr"
                className={name}
              />
              <Input
                name="min_points"
                type="number"
                step="1"
                min="0"
                max="100000"
                defaultValue={x.min_points}
                readOnly={x.min_points === 0}
                required
                aria-label={t("from")}
                dir="ltr"
                className={small}
              />
              <Button type="submit" variant="outline" size="pill-sm">
                {t("save")}
              </Button>
            </form>
            {x.min_points > 0 && (
              <form action={deleteRank}>
                <input type="hidden" name="id" value={x.id} />
                <ConfirmButton size="pill-sm" variant="ghost">
                  {t("delete")}
                </ConfirmButton>
              </form>
            )}
          </div>
        ))}
        <form action={addRank} className={row}>
          <input type="hidden" name="locale" value={locale} />
          <Input
            name="name_ar"
            required
            maxLength={40}
            placeholder={t("nameAr")}
            aria-label={t("nameAr")}
            className={name}
          />
          <Input
            name="name_en"
            required
            maxLength={40}
            placeholder={t("nameEn")}
            aria-label={t("nameEn")}
            dir="ltr"
            className={name}
          />
          <Input
            name="min_points"
            type="number"
            step="1"
            min="1"
            max="100000"
            required
            placeholder={t("from")}
            aria-label={t("from")}
            dir="ltr"
            className={small}
          />
          <Button type="submit" size="pill-sm">
            {t("add")}
          </Button>
        </form>
      </section>
    </div>
  );
}
