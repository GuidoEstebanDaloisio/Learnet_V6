import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Result } from 'antd';
import { logError } from '../utils/logger';

interface State {
  hasError: boolean;
}

/** Captura errores de renderizado, los loguea y muestra una pantalla de recuperación */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    logError(`Error de renderizado: ${error.message}`, { stack: error.stack, componentStack: info.componentStack });
  }

  render() {
    if (this.state.hasError)
      return (
        <Result
          status="error"
          title="Algo se rompió en esta pantalla"
          subTitle="El error quedó registrado. Recargá la página para seguir."
          extra={<Button type="primary" onClick={() => window.location.reload()}>Recargar</Button>}
        />
      );
    return this.props.children;
  }
}
