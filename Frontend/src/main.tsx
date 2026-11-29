import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App as AntApp, ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import { ThemeProvider } from '@mui/material/styles';
import { store } from './store';
import { antdTheme, applyCssVariables, layout, muiTheme } from './theme/theme';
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
        {/* Las ventanas emergentes no se cierran al tocar afuera, para no perder lo escrito.
            Se cierran con la X, con Cancelar o con la tecla Esc. */}
        <ConfigProvider theme={antdTheme} locale={esES} modal={{ mask: { closable: false } }}>
          {/* Los avisos emergentes aparecen debajo de la barra superior para no tapar la campana */}
          <AntApp notification={{ top: layout.headerHeight + 12 }}>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </AntApp>
        </ConfigProvider>
      </ThemeProvider>
    </Provider>
  </StrictMode>,
);
