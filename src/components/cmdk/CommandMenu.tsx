"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "cmdk";
import { Search, Gamepad2, Server, Trophy, Gift, Tag, Wrench, FileText, User, Settings } from "lucide-react";
const GROUPS = [
  { label: "Навигация", items: [
    { title: "Главная", icon: Search, href: "/" },
    { title: "Игры", icon: Gamepad2, href: "/games" },
    { title: "Мониторинг", icon: Server, href: "/servers" },
    { title: "Розыгрыши", icon: Gift, href: "/giveaways" },
    { title: "Промокоды", icon: Tag, href: "/promocodes" },
    { title: "Вайпы", icon: Wrench, href: "/wipes" },
    { title: "Блог", icon: FileText, href: "/blog" },
    { title: "Утилиты", icon: Wrench, href: "/tools" },
    { title: "Проекты", icon: Trophy, href: "/projects" },
  ]},
  { label: "Кабинет", items: [
    { title: "Профиль", icon: User, href: "/dashboard" },
    { title: "Мои серверы", icon: Server, href: "/dashboard/projects" },
    { title: "Магазин", icon: Trophy, href: "/dashboard/shop" },
    { title: "Биллинг", icon: Tag, href: "/dashboard/billing" },
    { title: "Подписки", icon: Gift, href: "/dashboard/subscriptions" },
    { title: "Тикеты", icon: FileText, href: "/dashboard/tickets" },
    { title: "Настройки", icon: Settings, href: "/dashboard/settings" },
  ]},
  { label: "Документация", items: [
    { title: "API v1.1", icon: FileText, href: "/docs/api" },
    { title: "Виджеты", icon: Wrench, href: "/docs/widgets" },
    { title: "Плагины", icon: Settings, href: "/docs/plugins" },
  ]},
];
export default function CommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
  const run = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#F2F1EA]/60 transition-colors hover:bg-white/10 hover:text-[#F2F1EA]"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Поиск…</span>
        <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘K</kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <Command className="rounded-lg border border-[#161A17]/10 bg-white shadow-2xl">
          <CommandInput placeholder="Найти сервер, игру, раздел…" className="border-b border-[#161A17]/10" />
          <CommandList>
            <CommandEmpty className="py-6 text-center text-sm text-[#6B7268]">Ничего не найдено</CommandEmpty>
            {GROUPS.map((group) => (
              <CommandGroup key={group.label} heading={<span className="label px-2">{group.label}</span>}>
                {group.items.map((item) => (
                  <CommandItem
                    key={item.href}
                    onSelect={() => run(item.href)}
                    className="flex items-center gap-3 cursor-pointer"
                  >
                    <item.icon className="h-4 w-4 text-[#6B7268]" />
                    <span className="text-sm">{item.title}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            <CommandSeparator />
            <CommandGroup heading={<span className="label px-2">Быстрые действия</span>}>
              <CommandItem onSelect={() => run("/servers")}>
                <Server className="h-4 w-4 text-[#6B7268]" />
                <span className="text-sm">Добавить сервер</span>
              </CommandItem>
              <CommandItem onSelect={() => run("/dashboard/tickets")}>
                <FileText className="h-4 w-4 text-[#6B7268]" />
                <span className="text-sm">Создать тикет</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}