import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#275e4f',
      light: '#4d8775',
      dark: '#16382f',
    },
    secondary: {
      main: '#bb6f30',
      light: '#d4945e',
      dark: '#8b4f1f',
    },
    background: {
      default: '#efe5d8',
      paper: '#fffaf2',
    },
    text: {
      primary: '#1f241f',
      secondary: '#526055',
    },
  },
  typography: {
    fontFamily: '"IBM Plex Sans", sans-serif',
    h4: {
      fontWeight: 600,
      letterSpacing: '-0.04em',
    },
    h6: {
      fontWeight: 600,
      letterSpacing: '-0.02em',
    },
    button: {
      fontWeight: 600,
      textTransform: 'none',
    },
  },
  shape: {
    borderRadius: 18,
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
    },
  },
});

