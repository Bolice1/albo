import { InlineAlert } from "@/components/ui/alert";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

function Trigger() {
  const { notify } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        notify({
          tone: "success",
          title: "Saved",
          description: "Your changes are live.",
          durationMs: 0,
        })
      }
    >
      Trigger toast
    </button>
  );
}

describe("InlineAlert and ToastProvider", () => {
  it("renders a dismissible inline alert with accessible role", () => {
    const onDismiss = vi.fn();
    render(
      <InlineAlert tone="info" title="Reminder" onDismiss={onDismiss}>
        Update your sleep input.
      </InlineAlert>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Reminder");
    expect(screen.getByText("Update your sleep input.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss message" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("shows and closes a toast popup via useToast", () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Trigger toast" }));
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(screen.getByText("Your changes are live.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close notification" }));
    expect(screen.queryByText("Your changes are live.")).not.toBeInTheDocument();
  });
});
