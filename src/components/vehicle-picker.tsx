// Choix d'un véhicule du catalogue Beev avec recherche (« Volvo EX60 », « model y rwd »)
// à la place d'une liste déroulante de près de 200 lignes : le menu natif s'ouvrait
// parfois en bas d'écran avec seulement ses premières lignes visibles.

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { Vehicle } from "@/lib/catalog";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const label = (v: Vehicle) => `${v.brand} ${v.model} · ${v.version}`.trim();
const MAX = 80;

export function VehiclePicker({
  vehicles, value, onChange, suggestions = [], placeholder = "Choisir…", extraOption, className = "",
}: {
  vehicles: Vehicle[];
  value: string;
  onChange: (id: string) => void;
  /** Correspondances proposées en tête (ex. rapprochement d'un devis). */
  suggestions?: Vehicle[];
  placeholder?: string;
  /** Option affichée en premier, hors catalogue (ex. « fiche du fichier »). */
  extraOption?: { id: string; label: string };
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const [reloading, setReloading] = useState(false);
  const reload = async () => {
    setReloading(true);
    try { await qc.refetchQueries({ queryKey: ["vehicles"] }); } finally { setReloading(false); }
  };
  // Liste vide à l'ouverture : le catalogue n'a pas pu être lu (session, réseau) → on relance la lecture.
  useEffect(() => { if (open && vehicles.length === 0) void reload(); }, [open, vehicles.length === 0]);

  const sorted = useMemo(
    () => [...vehicles].sort((a, b) => label(a).localeCompare(label(b))),
    [vehicles],
  );
  const index = useMemo(() => sorted.map((v) => ({ v, key: `${norm(label(v))} ${norm(`${v.brand}${v.model}`)}` })), [sorted]);

  const words = norm(search).split(" ").filter(Boolean);
  const found = words.length ? index.filter((x) => words.every((w) => x.key.includes(w))).map((x) => x.v) : sorted;
  const shown = found.slice(0, MAX);
  const sugg = words.length ? suggestions.filter((s) => found.some((f) => f.id === s.id)) : suggestions;
  const current = vehicles.find((v) => v.id === value);
  const currentLabel = current ? label(current) : extraOption && value === extraOption.id ? extraOption.label : "";

  const pick = (id: string) => { onChange(id); setOpen(false); setSearch(""); };
  const item = (v: Vehicle, k: string) => (
    <CommandItem key={k} value={k} onSelect={() => pick(v.id)} className="text-xs">
      <Check className={`mr-1.5 h-3.5 w-3.5 shrink-0 ${v.id === value ? "opacity-100" : "opacity-0"}`} />
      <span className="truncate">{label(v)}</span>
    </CommandItem>
  );

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch(""); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={`flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm ${className}`}
        >
          <span className={`truncate ${currentLabel ? "" : "text-muted-foreground"}`}>{currentLabel || placeholder}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[300px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={search} onValueChange={setSearch} placeholder="Rechercher : marque, modèle, version…" className="text-sm" />
          <CommandList className="max-h-[320px]">
            {sorted.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                {reloading ? "Chargement du catalogue…" : (
                  <>Le catalogue n'a pas pu être chargé.{" "}
                    <button type="button" className="font-medium text-foreground underline" onClick={() => void reload()}>Réessayer</button>
                  </>
                )}
              </div>
            ) : (
              <CommandEmpty>{`Aucun véhicule ne correspond à « ${search} ».`}</CommandEmpty>
            )}
            {extraOption && !words.length && (
              <CommandGroup heading="Fiche actuelle">
                <CommandItem value={`extra-${extraOption.id}`} onSelect={() => pick(extraOption.id)} className="text-xs">
                  <Check className={`mr-1.5 h-3.5 w-3.5 shrink-0 ${value === extraOption.id ? "opacity-100" : "opacity-0"}`} />
                  <span className="truncate">{extraOption.label}</span>
                </CommandItem>
              </CommandGroup>
            )}
            {sugg.length > 0 && (
              <CommandGroup heading="Correspondances">
                {sugg.map((v) => item(v, `s-${v.id}`))}
              </CommandGroup>
            )}
            {shown.length > 0 && (
              <CommandGroup heading={words.length ? `${found.length} résultat${found.length > 1 ? "s" : ""}${found.length > MAX ? ` (${MAX} premiers)` : ""}` : `Tout le catalogue (${sorted.length})`}>
                {shown.map((v) => item(v, `a-${v.id}`))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
