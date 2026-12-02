import { Check, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PurchaseOptionsDialogProps {
  productName: string;
  onContinue: () => void;
  onBuyNow: () => void;
}

export function PurchaseOptionsDialog({ productName, onContinue, onBuyNow }: PurchaseOptionsDialogProps) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-options-title"
      aria-describedby="purchase-options-description"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-border bg-card p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
          <Check className="h-6 w-6" />
        </div>
        <h2 id="purchase-options-title" className="rms-display mt-4 text-center text-2xl text-foreground">
          Produto adicionado!
        </h2>
        <p id="purchase-options-description" className="mt-2 text-center text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{productName}</span> está no seu carrinho. O que você quer fazer?
        </p>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          <Button type="button" variant="outline" onClick={onContinue} className="h-auto rounded-2xl px-4 py-3 text-sm font-semibold">
            Continuar comprando
          </Button>
          <Button type="button" onClick={onBuyNow} className="h-auto rounded-2xl rms-gradient-bg px-4 py-3 text-sm font-bold text-primary-foreground hover:opacity-95">
            <ShoppingBag className="mr-1.5 h-4 w-4" />
            Comprar agora
          </Button>
        </div>
      </div>
    </div>
  );
}