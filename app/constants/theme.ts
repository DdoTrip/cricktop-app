export const Colors = {
  light: {
    background: {
      main: "#FFFFFF",
      card: "#F5F5F5",
      overlay: "rgba(0,0,0,0.4)",
    },

    text: {
      primary: "#111111",
      secondary: "#828282",
      disabled: "#B0B0B0",
      inverse: "#FFFFFF",
    },

    brand: {
      primary: "#000000",
      secondary: "#E0E0E0",
      accent: "#BDFD00",
    },

    border: {
      subtle: "#E0E0E0",
      strong: "#CFCFCF",
    },

    status: {
      danger: "#FF2D2D",
    },
  },

  dark: {
    background: {
      main: "#0B0B0F",
      card: "#141418",
      overlay: "rgba(0,0,0,0.6)",
    },

    text: {
      primary: "#FFFFFF",
      secondary: "#828282",
      disabled: "#6F6F6F",
      inverse: "#000000",
    },

    brand: {
      primary: "#BDFD00",
      secondary: "#252525",
      accent: "#BDFD00",
    },

    border: {
      subtle: "#2F2F2F",
      strong: "#404040",
    },

    status: {
      danger: "#FF3B30",
    },
  },
};

export type ThemeMode = "light" | "dark";
