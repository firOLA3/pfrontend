/**
 * PulseFit Design System - Exact Figma Color Tokens + Dark Mode Palette
 */

export const lightColors = {
  // Signature PulseFit Brand
  primary: '#FE2E31',          // Figma fill_371f2046 (Signature Vibrant Red)
  primaryLight: '#FFEAEA',     // Figma fill_4c86fad2 (Soft Red / Light Accent)
  primarySoft: '#FFF5F5',      // Figma fill_97acd94c (Pill / Tag Background)
  primaryBorder: '#FFC9CA',    // Figma fill_41d15499

  // Backgrounds & Surfaces
  background: '#FFFFFF',       // Pure White for Light Mode
  surface: '#FFFBFB',          // Figma fill_818887c4 (Card Surface)
  surfaceSecondary: '#F3F3F3', // Figma fill_c8223be7
  border: '#E8E8E8',
  borderLight: 'rgba(255, 255, 255, 0.9)',

  // Typography
  textPrimary: '#000000',      // Figma fill_34dc0314 (Main Titles / Strong Text)
  textHeading: '#111111',      // Figma fill_a9212bf5
  textSecondary: '#666666',    // Figma fill_6763ac18 (Subtitles & Instructions)
  textMuted: '#5C5C5C',        // Figma fill_07bdcb17
  textDark: '#4D4D4D',         // Figma fill_e6bac9b0
  textWhite: '#FFFFFF',

  // Status & Utility
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  black: '#000000',
  white: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

export const darkColors: ThemeColors = {
  primary: '#FE2E31',
  primaryLight: '#3A1719',
  primarySoft: '#251315',
  primaryBorder: '#6E2326',

  background: '#0F0F12',
  surface: '#18181E',
  surfaceSecondary: '#23232B',
  border: '#2C2C36',
  borderLight: 'rgba(255, 255, 255, 0.08)',

  textPrimary: '#FFFFFF',
  textHeading: '#F5F5F7',
  textSecondary: '#B3B3BE',
  textMuted: '#91919D',
  textDark: '#D2D2DC',
  textWhite: '#FFFFFF',

  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  black: '#000000',
  white: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.72)',
};

export type ThemeColors = typeof lightColors;
export const colors = lightColors;
