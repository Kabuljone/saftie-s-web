import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="container-x flex flex-col items-center py-28 text-center">
      <p className="font-display text-7xl font-extrabold text-gradient">404</p>
      <h1 className="mt-4 text-2xl font-bold">Хуудас олдсонгүй</h1>
      <p className="mt-2 text-muted">Таны хайсан хуудас байхгүй эсвэл зөөгдсөн байна.</p>
      <ButtonLink href="/" className="mt-8">Нүүр хуудас руу буцах</ButtonLink>
    </section>
  );
}
