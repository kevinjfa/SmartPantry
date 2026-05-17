import React, { useMemo } from 'react';

import { DropdownField } from '@/components/DropdownField';
import { useUnits } from '@/context/UnitsContext';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  stackOrder?: number;
};

export function UnitSelectField({ label, value, onChange, disabled, stackOrder }: Props) {
  const { units } = useUnits();

  const options = useMemo(() => units, [units]);

  return (
    <DropdownField
      label={label}
      value={value}
      placeholder="Select a unit"
      disabled={disabled}
      onChange={onChange}
      stackOrder={stackOrder}
      options={options.map((unit) => ({
        key: `${unit.scope}-${unit.id}-${unit.name}`,
        label: unit.name,
        value: unit.name,
        description: unit.allows_decimal ? 'Decimal' : 'Whole numbers',
      }))}
    />
  );
}
