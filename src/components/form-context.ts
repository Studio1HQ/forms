"use client";

import { createContext } from "react";
import type { FormStatus } from "./form-bar";

/** What a form's tabs share. */
export type Info = { id: string; slug: string; title: string; status: FormStatus; canEdit: boolean; responses: number };
export const FormContext = createContext<Info | null>(null);
