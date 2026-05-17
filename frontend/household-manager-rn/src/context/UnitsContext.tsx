import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import type { UnitOption } from '@/types/api';
import { formatQuantityValue } from '@/utils/format';

type UnitsContextValue = {
  units: UnitOption[];
  ready: boolean;
  refreshUnits: () => Promise<void>;
  getUnit: (name?: string | null) => UnitOption | undefined;
  formatQuantity: (value?: number | string | null, unitName?: string | null, allowsDecimalOverride?: boolean) => string;
};

const UnitsContext = createContext<UnitsContextValue | null>(null);

function normalizeUnitKey(name?: string | null) {
  return name?.trim().toLowerCase() ?? '';
}

export function UnitsProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [ready, setReady] = useState(false);

  async function refreshUnits() {
    if (!token) {
      setUnits([]);
      setReady(true);
      return;
    }
    const rows = await apiRequest<UnitOption[]>('/units', { token });
    setUnits(rows);
    setReady(true);
  }

  useEffect(() => {
    setReady(false);
    refreshUnits().catch(() => {
      setUnits([]);
      setReady(true);
    });
  }, [token]);

  const unitMap = useMemo(() => {
    return new Map(units.map((unit) => [normalizeUnitKey(unit.name), unit]));
  }, [units]);

  function getUnit(name?: string | null) {
    return unitMap.get(normalizeUnitKey(name));
  }

  function formatQuantity(value?: number | string | null, unitName?: string | null, allowsDecimalOverride?: boolean) {
    const allowsDecimal = allowsDecimalOverride ?? getUnit(unitName)?.allows_decimal ?? true;
    return formatQuantityValue(value, allowsDecimal);
  }

  const value = useMemo<UnitsContextValue>(
    () => ({
      units,
      ready,
      refreshUnits,
      getUnit,
      formatQuantity,
    }),
    [ready, units]
  );

  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}

export function useUnits() {
  const context = useContext(UnitsContext);
  if (!context) {
    throw new Error('useUnits must be used inside UnitsProvider.');
  }
  return context;
}
