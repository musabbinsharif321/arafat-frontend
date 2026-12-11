'use client';

import React, { createContext, useContext } from 'react';

export type BanglaTypingMode = 'bijoy' | 'avro';

interface BanglaInputContextType {
  isBanglaEnabled: boolean;
  typingMode: BanglaTypingMode;
  setTypingMode: (mode: BanglaTypingMode) => void;
  toggleTypingMode: () => void;
}

const BanglaInputContext = createContext<BanglaInputContextType>({
  isBanglaEnabled: false,
  typingMode: 'bijoy',
  setTypingMode: () => {},
  toggleTypingMode: () => {},
});

export const useBanglaInput = () => useContext(BanglaInputContext);

/**
 * Pass-through provider: allows free native typing and pasting in any language
 * and with any system/third-party keyboard (English, Bangla, Bijoy, Avro, etc.).
 */
export function BanglaInputProvider({ children }: { children: React.ReactNode }) {
  return (
    <BanglaInputContext.Provider
      value={{
        isBanglaEnabled: false,
        typingMode: 'bijoy',
        setTypingMode: () => {},
        toggleTypingMode: () => {},
      }}
    >
      {children}
    </BanglaInputContext.Provider>
  );
}
