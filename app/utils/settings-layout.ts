export const settingsRowsClass = "grid grid-cols-[minmax(0,1fr)_max-content] gap-x-10 gap-y-6";

export const settingsFieldUi = {
  root: "grid grid-cols-subgrid col-span-full items-center justify-start justify-items-stretch gap-[inherit]",
  wrapper: "min-w-0",
  container: "justify-self-end"
} as const;

export const settingsFormFieldProps = {
  orientation: "horizontal",
  ui: {
    root: "grid min-h-8 grid-cols-1 items-center justify-items-stretch gap-x-10 gap-y-1 sm:grid-cols-[2fr_3fr]",
    labelWrapper: "justify-start gap-2",
    container: "min-w-0",
    error: "text-right"
  }
} as const;

export const settingsTextInputClass = "ms-auto w-fit min-w-[min(15rem,100%)] max-w-full";

export const settingsNameInputProps = {
  class: `flex ${settingsTextInputClass}`,
  ui: { base: "field-sizing-content w-auto min-w-0 grow" }
};

const popup = { content: { align: "end" } } as const;
export const settingsFormPopupDefaults = {
  select: popup,
  selectMenu: popup,
  inputMenu: { ...popup, ui: { tagsInput: "field-sizing-content max-w-full" } },
  popover: popup
};
