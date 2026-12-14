// Moldura dos ecrãs de entrada e de registo: painel de marca + formulário.
import type { ReactNode } from "react";
import { Blocks, Braces, Send, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import { Logo } from "./ui";

const FEATURES = [
  { icon: Blocks, title: "Modelos em tempo de execução", text: "Crie e altere tipos de conteúdo; cada mudança mostra a migração antes de ser aplicada." },
  { icon: Send, title: "Draft & Publish", text: "Rascunhos e versões publicadas lado a lado, com publicação atómica." },
  { icon: Braces, title: "API REST gerada", text: "Filtros, ordenação, paginação e relações, prontos a consumir." },
  { icon: ShieldCheck, title: "Sessões revogáveis", text: "Passwords com argon2id e sessões que pode terminar a qualquer momento." },
];

export function AuthLayout({ projectName, children }: { projectName?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[oklch(0.17_0.008_55)] p-12 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px] opacity-[0.07] [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_75%)]"
        />
        <div aria-hidden className="pointer-events-none absolute -top-40 -left-32 size-[520px] rounded-full bg-[oklch(0.64_0.2_38/0.35)] blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-48 size-[420px] rounded-full bg-[oklch(0.7_0.16_60/0.18)] blur-[120px]" />

        <div className="relative flex items-center gap-3">
          <Logo size={34} />
          <span className="text-lg font-semibold tracking-[-0.01em]">{projectName ?? "FoguCMS"}</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-[34px] leading-[1.15] font-semibold tracking-[-0.025em]">
            Conteúdo estruturado,
            <br />
            <span className="bg-gradient-to-r from-ember-400 to-[oklch(0.82_0.14_70)] bg-clip-text text-transparent">servido a partir de Fogu.</span>
          </h2>
          <ul className="mt-10 flex flex-col gap-6">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] ring-1 ring-white/10">
                  <f.icon size={17} className="text-ember-400" />
                </span>
                <div>
                  <div className="text-[14px] font-medium">{f.title}</div>
                  <div className="mt-0.5 text-[13px] leading-relaxed text-white/55">{f.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative text-[12px] text-white/40">FoguCMS · headless CMS inspirado no Strapi 5</div>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="animate-rise w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <Logo size={36} />
          </div>
          {children}
          <div className="mt-10 flex items-center gap-2 border-t border-separator pt-5 text-[12px] text-muted">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Servidor
            <code className="font-mono text-foreground/70">{api.base}</code>
          </div>
        </div>
      </main>
    </div>
  );
}
