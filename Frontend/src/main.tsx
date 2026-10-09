import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App as AntApp, ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import { ThemeProvider } from '@mui/material/styles';
import { store } from './store';
import { antdTheme, applyCssVariables, muiTheme } from './theme/theme';
import { installGlobalErrorLogging } from './utils/logger';
import ErrorBoundary from './components/ErrorBoundary';
import App from './App';
import './index.css';

applyCssVariables();
installGlobalErrorLogging();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <ThemeProvider theme={muiTheme}>
        <ConfigProvider theme={antdTheme} locale={esES}>
          <AntApp>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </AntApp>
        </ConfigProvider>
      </ThemeProvider>
    </Provider>
  </StrictMode>,
);
