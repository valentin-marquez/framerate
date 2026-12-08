import { QUOTE_VISIBILITIES, type QuoteDetail, type QuoteVisibility } from "@framerate/contracts";
import { IconDotsVertical, IconLoader2, IconPencil, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useDeleteQuote, useUpdateQuote } from "~/features/quote/hooks/useQuotes";
import { Button } from "~/shared/components/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/primitives/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/shared/components/primitives/dropdown-menu";
import { Input } from "~/shared/components/primitives/input";
import { Label } from "~/shared/components/primitives/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/shared/components/primitives/select";
import { Textarea } from "~/shared/components/primitives/textarea";
import { useTranslation } from "~/shared/hooks/use-translation";

interface QuoteOwnerMenuProps {
  quote: QuoteDetail;
  /** La cotización con el cambio: se muestra al instante y se reemplaza por la respuesta del servidor. */
  onChange: (quote: QuoteDetail) => void;
}

/** Lo que sólo ve el dueño: quién puede ver la cotización y, en el menú, editarla o borrarla. */
export function QuoteOwnerMenu({ quote, onChange }: QuoteOwnerMenuProps) {
  const { t } = useTranslation();
  const update = useUpdateQuote();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const changeVisibility = (visibility: QuoteVisibility) => {
    if (visibility === quote.visibility) return;
    const previous = quote;
    onChange({ ...quote, visibility });
    update.mutate(
      { id: quote.id, data: { visibility } },
      {
        onSuccess: onChange,
        onError: () => {
          onChange(previous);
          toast.error(t("quote_update_error"));
        },
      },
    );
  };

  return (
    <div className="flex items-center gap-2">
      <Select value={quote.visibility} onValueChange={(v) => changeVisibility(v as QuoteVisibility)}>
        <SelectTrigger size="sm" className="w-36" aria-label={t("quote_visibility")}>
          <SelectValue>{(v: QuoteVisibility) => t(`quote_visibility_${v}`)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {QUOTE_VISIBILITIES.map((v) => (
            <SelectItem key={v} value={v}>
              <span className="grid">
                {t(`quote_visibility_${v}`)}
                <span className="text-muted-foreground text-paragraph-xs">{t(`quote_visibility_hint_${v}`)}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Más acciones" />}>
          <IconDotsVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <IconPencil />
            {t("edit_quote")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
            <IconTrash />
            {t("delete_quote")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditQuoteDialog quote={quote} onChange={onChange} open={editing} onOpenChange={setEditing} />
      <DeleteQuoteDialog quote={quote} open={deleting} onOpenChange={setDeleting} />
    </div>
  );
}

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function EditQuoteDialog({ quote, onChange, open, onOpenChange }: QuoteOwnerMenuProps & DialogProps) {
  const { t } = useTranslation();
  const update = useUpdateQuote();
  const [name, setName] = useState(quote.name);
  const [description, setDescription] = useState(quote.description ?? "");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    update.mutate(
      { id: quote.id, data: { name, description } },
      {
        onSuccess: (detail) => {
          onChange(detail);
          onOpenChange(false);
        },
        onError: () => toast.error(t("quote_update_error")),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) {
          setName(quote.name);
          setDescription(quote.description ?? "");
        }
      }}
    >
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>{t("edit_quote_title")}</DialogTitle>
          <DialogDescription>{t("edit_quote_desc")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="quote-name" className="text-card-foreground/65">
              {t("name")}
            </Label>
            <Input id="quote-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="quote-description" className="text-card-foreground/65">
              {t("description_optional")}
            </Label>
            <Textarea
              id="quote-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="link" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={update.isPending || name.trim() === ""}>
              {update.isPending && <IconLoader2 className="size-4 animate-spin" />}
              {t("save_changes")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteQuoteDialog({ quote, open, onOpenChange }: { quote: QuoteDetail } & DialogProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const remove = useDeleteQuote();

  const confirm = () =>
    remove.mutate(quote.id, {
      onSuccess: () => {
        toast.success(t("quote_deleted"));
        navigate("/perfil");
      },
      onError: () => toast.error(t("quote_delete_error")),
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>{t("delete_quote_title")}</DialogTitle>
          <DialogDescription>{t("delete_quote_desc")}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="link" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="button" variant="destructive" disabled={remove.isPending} onClick={confirm}>
            {remove.isPending && <IconLoader2 className="size-4 animate-spin" />}
            {t("delete_quote")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
