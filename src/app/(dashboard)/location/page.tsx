"use client"

import { JobsBoard } from "@/components/jobs-board"

export default function LocationPage() {
  return <JobsBoard kind="location" title="Location de matériel" subtitle="Réservations sans chevauchement, sorties, retours, cautions et retards." />
}
