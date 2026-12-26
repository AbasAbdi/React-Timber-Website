import { useEffect, useState } from "react";
import axios from "axios";

const api = "http://localhost:8080/";

// Read on mount and after a local write. Reading during render created an
// endless fetch/setState loop for customer, product, basket and sale records.
export default function useRecords(resource) {
  const [records, setRecords] = useState({});

  useEffect(() => {
    let pending;
    let timer;
    let active = true;
    function refresh() {
      pending?.abort();
      pending = new AbortController();
      axios.get(api + resource, { signal: pending.signal })
        .then(({ data }) => setRecords(data))
        .catch(error => {
          if (!axios.isCancel(error)) console.error("Unable to load " + resource);
        });
    }

    const observer = axios.interceptors.response.use(response => {
      const { method, url } = response.config;
      if (active && method !== "get" && (url.startsWith(api) || url.startsWith("http://127.0.0.1:8080/"))) {
        clearTimeout(timer);
        timer = setTimeout(refresh, 50);
      }
      return response;
    });
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
      pending?.abort();
      axios.interceptors.response.eject(observer);
    };
  }, [resource]);

  return records;
}
