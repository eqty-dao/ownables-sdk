import { Checkbox } from "@heroui/react/checkbox";
import { FieldError } from "@heroui/react/field-error";
import { InputGroup } from "@heroui/react/input-group";
import { Label } from "@heroui/react/label";
import { TextField } from "@heroui/react/textfield";
import {
  Button,
  Dialog,
  DialogHeader,
  DialogContent,
  DialogActions,
  IconButton,
} from "@/components/ui";
import { useState } from "react";
import { AlertColor } from "@/components/ui";
import { ClipboardPaste as Paste, Wallet } from "lucide-react";

interface PromptDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (address: string, fee?: number | null) => void;
  title: string;
  severity?: AlertColor;
  cancel?: string;
  ok?: string;
  TextFieldProps?: { label?: string; className?: string; placeholder?: string };
  validate?: (value: string) => string;
  fee?: number | null;
  network?: string | null;
  actionType: "transfer" | "delete";
}

export default function PromptDialog(props: PromptDialogProps) {
  const { open, onClose, onSubmit, validate, fee } = props;
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const isTransfer = props.actionType === "transfer";

  const close = () => {
    setError(null);
    setAddress("");
    setAcknowledged(false);
    onClose();
  };

  const changeAddress = (value: string) => {
    setError(null);
    setAddress(value);
    setAcknowledged(false);
  };

  const submit = () => {
    if (isTransfer && !acknowledged) return;
    const validationError = validate && validate(address);
    if (validationError) {
      setError(validationError);
      return;
    }
    onSubmit(address, fee);
    close();
  };

  const handlePaste = async () => {
    try {
      changeAddress(await navigator.clipboard.readText());
    } catch (err) {
      console.error("Failed to read clipboard contents: ", err);
    }
  };

  return (
    <Dialog open={open} onClose={close}>
      <DialogHeader title={props.title} />
      <DialogContent className="mx-0 space-y-5 pt-0">
        {props.TextFieldProps && (
          <TextField
            className={props.TextFieldProps.className}
            fullWidth
            isRequired
            isInvalid={!!error}
            validationBehavior="aria"
            value={address}
            onChange={changeAddress}
          >
            <Label>{props.TextFieldProps.label}</Label>
            <InputGroup fullWidth>
              <InputGroup.Prefix>
                <Wallet className="size-4" aria-hidden="true" />
              </InputGroup.Prefix>
              <InputGroup.Input placeholder={props.TextFieldProps.placeholder} autoFocus />
              <InputGroup.Suffix>
                <IconButton aria-label="Paste recipient address" onClick={handlePaste}>
                  <Paste aria-hidden="true" />
                </IconButton>
              </InputGroup.Suffix>
            </InputGroup>
            {error && <FieldError>{error}</FieldError>}
          </TextField>
        )}
        {isTransfer && (
          <Checkbox isSelected={acknowledged} onChange={setAcknowledged}>
            <Checkbox.Content className="items-start">
              <Checkbox.Control className="mt-0.5 shrink-0">
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label className="text-sm leading-relaxed">
                I understand that the recipient will become the owner of this Ownable and I will no longer be able to use it. If I enter an incorrect address, I will lose my Ownable. <strong>This transfer cannot be undone.</strong>
              </Label>
            </Checkbox.Content>
          </Checkbox>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="ghost" onClick={close}>
          {props.cancel || "Cancel"}
        </Button>
        <Button
          variant={props.severity === "error" ? "danger" : "primary"}
          disabled={isTransfer && !acknowledged}
          onClick={submit}
        >
          {props.ok || (isTransfer ? "Transfer" : "Ok")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
