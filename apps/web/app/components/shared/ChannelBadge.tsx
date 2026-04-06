import React from "react";
import styles from "./ChannelBadge.module.css";

type Channel = "facebook" | "instagram" | "whatsapp" | "website";

const channelConfig: Record<Channel, { label: string; className: string }> = {
  facebook: { label: "Facebook", className: "facebook" },
  instagram: { label: "Instagram", className: "instagram" },
  whatsapp: { label: "WhatsApp", className: "whatsapp" },
  website: { label: "Website", className: "website" },
};

interface ChannelBadgeProps {
  channel: Channel;
  size?: "sm" | "md";
}

export default function ChannelBadge({ channel, size = "sm" }: ChannelBadgeProps) {
  const config = channelConfig[channel];
  return (
    <span className={`${styles.badge} ${styles[config.className]} ${styles[size]}`}>
      {config.label}
    </span>
  );
}
