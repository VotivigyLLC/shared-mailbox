import { Field, Select } from 'twenty-ui/primitives/input';

type SettingSelectProps<TValue extends string> = {
  label: string;
  options: { value: TValue; label: string }[];
  value: TValue;
  onValueChange: (value: TValue) => void;
  disabled?: boolean;
};

// SelectInput without its sideways collision handling: Twenty 2.74 mislocates the screen edge of
// app widgets, which moves the menu away from its field
export const SettingSelect = <TValue extends string>({
  label,
  options,
  value,
  onValueChange,
  disabled = false,
}: SettingSelectProps<TValue>) => (
  <Field.Root disabled={disabled} style={{ width: '100%' }}>
    <Field.Label>{label}</Field.Label>
    <Select.Root<TValue>
      items={options}
      value={value}
      onValueChange={(nextValue) => {
        if (nextValue !== null && nextValue !== value) {
          onValueChange(nextValue);
        }
      }}
      disabled={disabled}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Icon />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          align="start"
          sideOffset={4}
          alignItemWithTrigger={false}
          collisionAvoidance={{ side: 'flip', align: 'none' }}
        >
          <Select.Popup>
            {options.map((option) => (
              <Select.Item key={option.value} value={option.value}>
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  </Field.Root>
);
