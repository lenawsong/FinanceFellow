import { useState, useEffect } from "react";

interface SaveOrUpdateBarProps {
  /** id of the currently loaded saved plan, if any — enables the "Update" button */
  loadedId: string | null;
  loadedName: string | null;
  onSaveNew: (name: string) => void;
  onUpdate: (name: string) => void;
  /** Called shortly after a successful save/update, so the modal can close itself. */
  onDone?: () => void;
}

export function SaveOrUpdateBar({
  loadedId,
  loadedName,
  onSaveNew,
  onUpdate,
  onDone,
}: SaveOrUpdateBarProps) {
  const [name, setName] = useState(loadedName ?? "");
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    setName(loadedName ?? "");
  }, [loadedId, loadedName]);

  const flashThenClose = (message: string) => {
    setFlash(message);
    setTimeout(() => {
      setFlash(null);
      onDone?.();
    }, 900);
  };

  return (
    <div className="save-plan-modal-content">
      <input
        type="text"
        placeholder='Name this plan (e.g. "Aggressive")'
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="save-plan-input"
        autoFocus
      />
      <div className="save-plan-buttons">
        <button
          type="button"
          className="save-plan-button save-plan-button-primary"
          onClick={() => {
            onSaveNew(name);
            setName("");
            flashThenClose("Saved ✓");
          }}
        >
          {flash === "Saved ✓" ? flash : "Save plan"}
        </button>
        {loadedId && (
          <button
            type="button"
            className="save-plan-button"
            onClick={() => {
              onUpdate(name);
              flashThenClose("Updated ✓");
            }}
          >
            {flash === "Updated ✓" ? flash : "Update loaded plan"}
          </button>
        )}
      </div>
      {loadedId && (
        <p className="save-plan-hint">
          Currently editing "{loadedName}". "Save plan" saves this as a brand
          new entry; "Update loaded plan" overwrites the one you loaded.
        </p>
      )}
    </div>
  );
}
