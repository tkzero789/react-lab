"use client"

/* Select for how the traveler gets to a stop from the previous stop */

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { TRANSPORTS, type Transport } from "@/types/trip"
import { TRANSPORT_INFO } from "../lib/transport"

const NONE = "none"

type Props = {
  id: string
  value: Transport | undefined
  onChange: (value: Transport | null) => void
}

export default function TransportField({ id, value, onChange }: Props) {
  return (
    <Select
      value={value ?? NONE}
      onValueChange={(next) =>
        onChange(next === NONE ? null : (next as Transport))
      }
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue>
          {(selected: string) => {
            if (selected === NONE) {
              return <span className="text-muted-foreground">Not set</span>
            }
            const { icon: Icon, label } = TRANSPORT_INFO[selected as Transport]
            return (
              <>
                <Icon className="text-muted-foreground" />
                {label}
              </>
            )
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>Not set</SelectItem>
        {TRANSPORTS.map((transport) => {
          const { icon: Icon, label } = TRANSPORT_INFO[transport]
          return (
            <SelectItem key={transport} value={transport}>
              <Icon />
              {label}
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
