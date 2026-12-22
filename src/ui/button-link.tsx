import type { ComponentProps } from "react";
import { createLink } from "@tanstack/react-router";

type Props = ComponentProps<"a"> & { variant?: "solid" | "quiet" };

/** A link to a page that looks like a `Button`, from the styles of its `data-slot`. */
export const ButtonLink = createLink(({ variant, ...props }: Props) => (
  <a data-slot="button" data-variant={variant} {...props} />
));
