import type { FormInstance } from 'antd';

// Validar un formulario de AntD: devuelve null si hay campos inválidos
export async function validated<T = any>(form: FormInstance<T>): Promise<T | null> {
  try {
    return await form.validateFields();
  } catch {
    return null;
  }
}
