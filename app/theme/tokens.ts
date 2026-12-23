import type { TextStyle } from "react-native";

// Spacing system (padding, margin)
export const spacing = {
  xs: 4, // micro spacing (icon <-> text)
  sm: 8, // base spacing (vertical default)
  md: 16, // bloques UI
  lg: 24, // secciones
  xl: 32, // overlays / safe areas
};

// Gap system (flex gap)
export const gap = {
  xs: 4, // icon + number
  sm: 8, // text stacks
  md: 12, // header / actions
  lg: 16, // pills / nav groups
};

// Border radius system
export const radius = {
  sm: 8, // inputs / small UI
  md: 12, // cards
  lg: 24, // glass / floating cards
  pill: 999, //pilss / avatars
};

// Font sizes
export const fontSize = {
  xs: 12, // captions
  sm: 14, // meta, usernames
  md: 16, // body / inputs
  lg: 24, // section titles
  xl: 48, // hero title
};

// Font weights (Inter)
export const fontWeight = {
  regular: "400" as TextStyle["fontWeight"],
  medium: "500" as TextStyle["fontWeight"],
  semibold: "600" as TextStyle["fontWeight"],
};

// Semantic typography
export const typography: {
  titleXL: TextStyle;
  title: TextStyle;
  subtitle: TextStyle;
  body: TextStyle;
  caption: TextStyle;
} = {
  titleXL: {
    fontSize: fontSize.xl,
    lineHeight: 58,
    fontWeight: fontWeight.medium,
  },

  title: {
    fontSize: fontSize.lg,
    lineHeight: 30,
    fontWeight: fontWeight.semibold,
  },

  subtitle: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    fontWeight: fontWeight.medium,
  },

  body: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: fontWeight.medium,
  },

  caption: {
    fontSize: fontSize.xs,
    lineHeight: 17,
    fontWeight: fontWeight.regular,
  },
};

// Icon sizes
export const iconSize = {
  sm: 20, // inline icons
  md: 24, // feed actions (herat, comment)
  lg: 28, // primary emphasis
};

// Avatar sizes
export const avatarSize = {
  sm: 32, // feed username
  md: 40, // lists
  lg: 48, // profile header
};

// Component sizes
export const componentSize = {
  inputHeight: 40,
  buttonHeight: 44,
  pillHeight: 36,
  navBarHeight: 64,
  headerHeight: 56,
};

// Comments
export const comment = {
  bubblePaddingVertical: 10,
  bubblePaddingHorizontal: 14,
  bubbleMaxWidth: "85%",
};

// Sheets / Bottom panels
export const sheet = {
  headerHeight: 48,
  inputHeight: 44,
  bottomInset: 16,
};

// Opacity system
export const opacity = {
  muted: 0.7, // secondary text
  disabled: 0.4, // disabled states
  overlay: 0.8, // overlays / scrims
};

// Z-index system
export const zIndex = {
  video: 1,
  feedUI: 5,
  sheet: 10,
  input: 20,
  modal: 30,
};

// Glass UI
export const glass = {
  blur: 20,
  opacity: 0.2,
  padding: spacing.md,
  radius: radius.lg,
};
