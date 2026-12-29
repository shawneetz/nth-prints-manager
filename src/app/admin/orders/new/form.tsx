/**
 * form for adding an order from chat
 */

"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { createOrder } from "../../actions";

/**
 * shows name and contact only for a new client
 */
export function NewOrderForm({ clients }: { clients: { id: number; name: string }[] }) {
  const [client, setClient] = useState("new");
  return (
    <ActionForm action={createOrder} submit="Create order">
      <div className="space-y-5">
        <label className="label">
          Client
          <select
            name="client"
            value={client}
            onChange={(event) => setClient(event.target.value)}
            className="field mt-1.5 font-normal"
          >
            <option value="new">New client</option>
            {clients.map((knownClient) => (
              <option key={knownClient.id} value={knownClient.id}>
                {knownClient.name}
              </option>
            ))}
          </select>
        </label>
        <div hidden={client !== "new"} className="space-y-5">
          <label className="label">
            Client name
            <input name="name" className="field mt-1.5 font-normal" />
          </label>
          <label className="label">
            Contact <span className="hint">Facebook name, mobile or email</span>
            <input name="contact" className="field mt-1.5 font-normal" />
          </label>
        </div>
        <label className="label">
          Order name
          <input
            name="project"
            className="field mt-1.5 font-normal"
            placeholder="Customized tissue box"
          />
        </label>
        <label className="label">
          Details <span className="hint">(optional)</span>
          <textarea name="description" rows={3} className="field mt-1.5 font-normal" />
        </label>
        <label className="label">
          Target date <span className="hint">(optional)</span>
          <input name="due_date" type="date" className="field mt-1.5 font-normal" />
        </label>
        <label className="label">
          Delivery
          <select name="delivery_method" className="field mt-1.5 font-normal">
            {["Not sure yet", "Pickup", "Courier", "Meet-up"].map((deliveryOption) => (
              <option key={deliveryOption}>{deliveryOption}</option>
            ))}
          </select>
        </label>
      </div>
    </ActionForm>
  );
}
