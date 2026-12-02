/** Large tap-target day checkboxes. The checkbox stays in the tab order with a visible focus ring. */
export function DayPicker({
  legend,
  days,
  selected,
  name = "deliveryDays",
}: {
  legend: string;
  days: { value: string; label: string }[];
  selected: string[];
  name?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium text-bark">{legend}</legend>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {days.map((d) => (
          <label
            key={d.value}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-sand bg-white text-base has-[:checked]:border-leaf has-[:checked]:bg-leaf/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-leaf/50"
          >
            <input type="checkbox" name={name} value={d.value} defaultChecked={selected.includes(d.value)} className="sr-only" />
            {d.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
