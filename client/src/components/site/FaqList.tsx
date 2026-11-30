import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Accordion className="overflow-hidden rounded-3xl border border-border bg-card">
      {items.map((f) => (
        <AccordionItem key={f.q} value={f.q} className="border-border px-5">
          <AccordionTrigger className="py-5 text-base font-semibold hover:no-underline">{f.q}</AccordionTrigger>
          <AccordionContent className="pb-5 text-[15px] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
