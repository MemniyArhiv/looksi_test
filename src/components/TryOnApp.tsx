"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { prepareImage } from "@/lib/prepare-image";

type Step = "home" | "upload" | "generating" | "result";
type Slot = "person" | "product";

const STATUS_MESSAGES = [
  "Загружаем фотографии…",
  "Готовим примерку…",
  "Модель надевает одежду…",
  "Подгоняем посадку и свет…",
  "Собираем студийный фон…",
  "Почти готово…",
];

function PreviewCard({
  slot,
  label,
  hint,
  previewUrl,
  fileName,
  disabled,
  onPick,
  onClear,
}: {
  slot: Slot;
  label: string;
  hint: string;
  previewUrl: string | null;
  fileName: string | null;
  disabled: boolean;
  onPick: (slot: Slot, file: File) => void;
  onClear: (slot: Slot) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-line bg-cream shadow-[0_10px_30px_rgba(26,22,18,0.05)]">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(slot, file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="flex min-h-[210px] w-full flex-col items-stretch text-left disabled:opacity-60"
      >
        {previewUrl ? (
          <div className="relative h-[230px] w-full bg-sand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={label}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent p-4 pt-10 text-cream">
              <p className="text-xs uppercase tracking-[0.18em] text-cream/70">{label}</p>
              <p className="truncate text-sm">{fileName}</p>
            </div>
          </div>
        ) : (
          <div className="flex min-h-[210px] flex-col items-center justify-center gap-3 px-6 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-ink/25 text-xl text-terracotta">
              +
            </span>
            <div>
              <p className="font-display text-2xl tracking-tight">{label}</p>
              <p className="mt-1 max-w-[16rem] text-sm leading-5 text-muted">{hint}</p>
            </div>
          </div>
        )}
      </button>
      {previewUrl ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onClear(slot)}
          className="absolute right-3 top-3 rounded-full bg-cream/90 px-3 py-1 text-xs font-medium text-ink shadow-sm"
        >
          Заменить
        </button>
      ) : null}
    </div>
  );
}

export function TryOnApp() {
  const [step, setStep] = useState<Step>("home");
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [productFile, setProductFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState<string | null>(null);
  const [productPreview, setProductPreview] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<Slot | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [statusIndex, setStatusIndex] = useState(0);
  const submittingRef = useRef(false);
  const personPreviewRef = useRef<string | null>(null);
  const productPreviewRef = useRef<string | null>(null);

  personPreviewRef.current = personPreview;
  productPreviewRef.current = productPreview;

  useEffect(() => {
    return () => {
      if (personPreviewRef.current) URL.revokeObjectURL(personPreviewRef.current);
      if (productPreviewRef.current) URL.revokeObjectURL(productPreviewRef.current);
    };
  }, []);

  useEffect(() => {
    if (step !== "generating") return;
    setStatusIndex(0);
    const timer = window.setInterval(() => {
      setStatusIndex((current) => (current + 1) % STATUS_MESSAGES.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [step]);

  const canGenerate = Boolean(personFile && productFile && !busySlot);

  const statusText = useMemo(
    () => STATUS_MESSAGES[statusIndex] ?? STATUS_MESSAGES[0],
    [statusIndex],
  );

  async function handlePick(slot: Slot, file: File) {
    setUploadError(null);
    setGenerateError(null);
    setBusySlot(slot);
    try {
      const prepared = await prepareImage(file, {
        backdrop: slot === "person" ? "studio" : "white",
      });
      const preview = URL.createObjectURL(prepared);
      if (slot === "person") {
        setPersonPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return preview;
        });
        setPersonFile(prepared);
      } else {
        setProductPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return preview;
        });
        setProductFile(prepared);
      }
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "Не удалось загрузить изображение.",
      );
    } finally {
      setBusySlot(null);
    }
  }

  function handleClear(slot: Slot) {
    if (slot === "person") {
      setPersonFile(null);
      setPersonPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    } else {
      setProductFile(null);
      setProductPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }

  function resetToUpload() {
    submittingRef.current = false;
    setResultUrl(null);
    setGenerateError(null);
    setUploadError(null);
    setStep("upload");
  }

  async function handleGenerate() {
    if (!personFile || !productFile || submittingRef.current) return;
    submittingRef.current = true;
    setGenerateError(null);
    setStep("generating");

    const body = new FormData();
    body.append("person", personFile);
    body.append("product", productFile);

    try {
      const response = await fetch("/api/try-on", {
        method: "POST",
        body,
      });
      const payload = (await response.json().catch(() => null)) as
        | { imageUrl?: string; error?: string }
        | null;

      if (!response.ok || !payload?.imageUrl) {
        throw new Error(payload?.error || "Не удалось сгенерировать примерку.");
      }

      setResultUrl(payload.imageUrl);
      setStep("result");
    } catch (error) {
      setGenerateError(
        error instanceof Error ? error.message : "Не удалось сгенерировать примерку.",
      );
      setStep("upload");
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
      <div className="looksi-grain absolute inset-0" />

      {step === "home" ? (
        <section className="relative z-10 flex min-h-[calc(100dvh-2rem)] flex-col">
          <p className="text-xs uppercase tracking-[0.28em] text-muted">Looksi</p>
          <div className="mt-auto">
            <div
              className="mb-10 flex h-36 items-end justify-center"
              style={{ animation: "looksi-float 5s ease-in-out infinite" }}
            >
              <div className="relative h-32 w-24 rounded-[40px_40px_18px_18px] border border-ink/15 bg-gradient-to-b from-cream to-sand shadow-inner">
                <div className="absolute left-1/2 top-5 h-10 w-10 -translate-x-1/2 rounded-full border border-ink/10" />
                <div className="absolute inset-x-3 bottom-4 h-16 rounded-t-[28px] bg-terracotta/90" />
              </div>
            </div>
            <h1 className="font-display text-[3.15rem] leading-[0.92] tracking-tight">
              Примерьте одежду
              <span className="block text-terracotta">до покупки</span>
            </h1>
            <p className="mt-5 max-w-sm text-[15px] leading-6 text-ink-soft">
              Два фото — и вы увидите, как вещь сидит на вас. Работает прямо в браузере
              iPhone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStep("upload")}
            className="mt-10 h-14 w-full rounded-full bg-ink text-base font-medium text-cream transition active:scale-[0.98]"
          >
            Начать
          </button>
        </section>
      ) : null}

      {step === "upload" || step === "generating" ? (
        <section className="relative z-10 flex flex-1 flex-col">
          <header className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-muted">Шаг 2</p>
              <h2 className="font-display text-4xl tracking-tight">Загрузка</h2>
            </div>
            <button
              type="button"
              onClick={() => setStep("home")}
              disabled={step === "generating"}
              className="text-sm text-muted disabled:opacity-40"
            >
              Назад
            </button>
          </header>

          <div className="flex flex-col gap-4">
            <PreviewCard
              slot="person"
              label="Человек"
              hint="Фото в полный рост, лучше при дневном свете"
              previewUrl={personPreview}
              fileName={personFile?.name ?? null}
              disabled={step === "generating" || busySlot !== null}
              onPick={handlePick}
              onClear={handleClear}
            />
            <PreviewCard
              slot="product"
              label="Одежда"
              hint="Каталожное фото вещи, которую хотите примерить"
              previewUrl={productPreview}
              fileName={productFile?.name ?? null}
              disabled={step === "generating" || busySlot !== null}
              onPick={handlePick}
              onClear={handleClear}
            />
          </div>

          {busySlot ? (
            <p className="mt-4 text-sm text-muted">Обрабатываем изображение…</p>
          ) : null}
          {uploadError ? (
            <p className="mt-4 text-sm text-danger">{uploadError}</p>
          ) : null}
          {generateError ? (
            <p className="mt-4 text-sm text-danger">{generateError}</p>
          ) : null}

          <div className="mt-auto pt-6">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!canGenerate || step === "generating"}
              className="h-14 w-full rounded-full bg-terracotta text-base font-medium text-cream transition enabled:active:scale-[0.98] disabled:bg-sand disabled:text-muted"
            >
              {step === "generating" ? "Генерация…" : "Примерить"}
            </button>
            <p className="mt-3 text-center text-xs leading-5 text-muted">
              JPG, PNG, WEBP или HEIC · до 20 МБ. Большие фото сжимаются автоматически.
            </p>
          </div>
        </section>
      ) : null}

      {step === "generating" ? (
        <div className="absolute inset-0 z-20 flex flex-col bg-paper/92 px-6 backdrop-blur-sm">
          <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center text-center">
            <div className="relative mb-8 h-28 w-28">
              <div
                className="absolute inset-0 rounded-full border-[3px] border-sand border-t-terracotta"
                style={{ animation: "looksi-spin 1s linear infinite" }}
              />
              <div
                className="absolute inset-4 rounded-full bg-cream shadow-inner"
                style={{ animation: "looksi-pulse 1.8s ease-in-out infinite" }}
              />
              <div className="absolute inset-0 flex items-center justify-center font-display text-3xl text-terracotta">
                L
              </div>
            </div>
            <p className="text-xs uppercase tracking-[0.26em] text-muted">Генерация</p>
            <h2 className="mt-2 font-display text-4xl tracking-tight">Собираем образ</h2>
            <p className="mt-3 text-[15px] text-ink-soft">{statusText}</p>
            <div className="mt-8 h-1.5 w-full overflow-hidden rounded-full bg-sand">
              <div
                className="h-full w-1/2 rounded-full bg-terracotta"
                style={{ animation: "looksi-progress 1.4s ease-in-out infinite" }}
              />
            </div>
            <p className="mt-6 max-w-xs text-xs leading-5 text-muted">
              Обычно это занимает 15–40 секунд. Не закрывайте страницу и не отправляйте
              запрос повторно.
            </p>
          </div>
        </div>
      ) : null}

      {step === "result" && resultUrl ? (
        <section className="relative z-10 flex min-h-[calc(100dvh-2rem)] flex-col">
          <header className="mb-5">
            <p className="text-xs uppercase tracking-[0.24em] text-muted">Готово</p>
            <h2 className="font-display text-4xl tracking-tight">Ваша примерка</h2>
          </header>
          <div className="overflow-hidden rounded-[28px] border border-line bg-cream shadow-[0_16px_40px_rgba(26,22,18,0.08)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resultUrl}
              alt="Результат виртуальной примерки"
              className="max-h-[62dvh] w-full object-contain"
              style={{
                background:
                  "linear-gradient(180deg, #f7f3ec 0%, #efe8de 58%, #d6cdc1 100%)",
              }}
            />
          </div>
          <div className="mt-auto flex flex-col gap-3 pt-6">
            <a
              href={resultUrl}
              download="looksi-try-on.jpg"
              target="_blank"
              rel="noreferrer"
              className="flex h-14 items-center justify-center rounded-full border border-ink/15 bg-cream text-base font-medium"
            >
              Открыть оригинал
            </a>
            <button
              type="button"
              onClick={resetToUpload}
              className="h-14 w-full rounded-full bg-ink text-base font-medium text-cream active:scale-[0.98]"
            >
              Попробовать ещё раз
            </button>
          </div>
        </section>
      ) : null}
    </main>
  );
}
