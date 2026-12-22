import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(5, "Informe um e-mail válido.")
  .max(254, "E-mail muito longo.")
  .email("Informe um e-mail válido.");

export const passwordSchema = z
  .string()
  .min(10, "A senha precisa ter ao menos 10 caracteres.")
  .max(200, "A senha é muito longa.")
  .refine((value) => /[a-zA-Z]/.test(value), "A senha precisa conter letras.")
  .refine((value) => /[0-9]/.test(value), "A senha precisa conter números.");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Informe seu nome.")
  .max(80, "Nome muito longo.");

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  organizationName: z.string().trim().min(2).max(80).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe sua senha."),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({ token: z.string().min(10) });

export const resendVerificationSchema = z.object({ email: emailSchema });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Informe sua senha atual."),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({ name: nameSchema });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
