import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ColorPickerDropdown, type ColorPickerOption } from "./ColorPickerDropdown";

const OPTIONS: readonly ColorPickerOption[] = [
  {
    valueId: "aiiro-jis-01",
    name: "藍色",
    reading: "あいいろ",
    romanizedName: "aiiro",
    hex: "#2E4B71",
  },
  {
    valueId: "sakurairo-jis-01",
    name: "桜色",
    reading: "さくらいろ",
    romanizedName: "sakurairo",
    hex: "#F4DEDF",
  },
  {
    valueId: "moegi-jis-01",
    name: "萌黄",
    reading: "もえぎ",
    romanizedName: "moegi",
    hex: "#95AB27",
  },
];

describe("ColorPickerDropdown", () => {
  it("displays an opaque color swatch before the color name and selects via filter and click", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <div>
        <span id="picker-label">基準色を選択</span>
        <ColorPickerDropdown
          id="harmony-base-select"
          labelId="picker-label"
          options={OPTIONS}
          selectedValueId="aiiro-jis-01"
          onSelect={onSelect}
        />
      </div>,
    );

    const trigger = screen.getByRole("button", { name: /基準色を選択/ });
    const triggerSwatch = trigger.querySelector('[data-hex="#2E4B71"]') as HTMLElement | null;
    expect(triggerSwatch).not.toBeNull();
    expect(triggerSwatch?.style.backgroundColor).toBeTruthy();

    fireEvent.click(trigger);
    const filterInput = screen.getByLabelText("基準色を絞り込む");
    fireEvent.change(filterInput, { target: { value: "サクラ" } });

    const option = screen.getByRole("option", { name: /桜色/ });
    expect(option.querySelector('[data-hex="#F4DEDF"]')).not.toBeNull();
    fireEvent.click(option);

    expect(onSelect).toHaveBeenCalledWith("sakurairo-jis-01");
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  });

  it("supports keyboard navigation (ArrowDown, Enter, Escape) and HEX filtering", () => {
    const onSelect = vi.fn();
    render(
      <div>
        <span id="picker-label">基準色を選択</span>
        <ColorPickerDropdown
          id="harmony-base-select"
          labelId="picker-label"
          options={OPTIONS}
          selectedValueId="aiiro-jis-01"
          onSelect={onSelect}
        />
      </div>,
    );

    const trigger = screen.getByRole("button", { name: /基準色を選択/ });
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const filterInput = screen.getByLabelText("基準色を絞り込む");
    fireEvent.change(filterInput, { target: { value: "#95ab" } });

    expect(screen.getByRole("option", { name: /萌黄/ })).toBeInTheDocument();
    fireEvent.keyDown(filterInput, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("moegi-jis-01");

    // Re-open and close with Escape
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText("基準色を絞り込む"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
