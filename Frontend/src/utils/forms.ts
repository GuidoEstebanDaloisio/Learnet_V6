import type { FormInstance } from 'antd';

/**
 * Valida un formulario de AntD. Si hay campos inválidos devuelve null (AntD ya muestra
 * los mensajes debajo de cada campo) en lugar de lanzar un error sin manejar.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function validated<T = any>(form: FormInstance<T>): Promise<T | null> {
  try {
    return await form.validateFields();
  } catch {
    return null;
  }
}
