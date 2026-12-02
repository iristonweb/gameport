"use client";
import * as React from "react";
import Link from "next/link";
import { Search, Gamepad2, Server, ShoppingBag, User, Command } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Command as CommandPrimitive, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
const navItems = [
  { name: "Главная", href: "/", icon: Gamepad2 },
  { name: "Игры", href: "/games", icon: Gamepad2 },
  { name: "Мониторинг", href: "/servers", icon: Server },
  { name: "Магазин", href: "/shop", icon: ShoppingBag },
];
export function Header() {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight text-primary">
            <Gamepad2 className="h-6 w-6" />
            <span>GAMEPORT</span>
          </Link>
          <nav className="hidden md:flex items-center gap-4">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="text-sm font-medium text-text-muted hover:text-primary transition-colors">
                {item.name}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="relative h-9 w-full justify-start rounded-md bg-surface text-sm font-normal text-muted-foreground shadow-none sm:pr-12 md:w-64 lg:w-80 border-border hover:bg-surfaceHover hover:text-text">
                <Search className="mr-2 h-4 w-4" />
                <span className="hidden lg:inline-flex">Поиск серверов, игр...</span>
                <span className="inline-flex lg:hidden">Поиск...</span>
                <kbd className="pointer-events-none absolute right-[0.3rem] top-[0.3rem] hidden h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
                  <Command className="h-3 w-3" /> K
                </kbd>
              </Button>
            </DialogTrigger>
            <DialogContent className="overflow-hidden p-0 shadow-2xl border-border bg-surface">
              <CommandPrimitive className="h-full w-full flex flex-col max-h-[400px] bg-surface">
                <CommandInput placeholder="Введите запрос..." className="border-none focus:ring-0 text-text placeholder:text-muted-foreground" />
                <CommandList>
                  <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">Ничего не найдено.</CommandEmpty>
                  <CommandGroup heading="Навигация">
                    {navItems.map((item) => (
                      <CommandItem key={item.href} value={item.name} className="cursor-pointer text-text hover:bg-surfaceHover aria-selected:bg-surfaceHover">
                        <item.icon className="mr-2 h-4 w-4 text-primary" />
                        <Link href={item.href} className="flex-1">{item.name}</Link>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </CommandPrimitive>
            </DialogContent>
          </Dialog>
          <Button variant="default" className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2">
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">Войти через Steam</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
