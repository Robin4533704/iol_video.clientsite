// useAxios.js — simple axios hook for localhost:5000

import { useState, useEffect, useCallback } from "react";
import axios from "axios";

// Create pre-configured axios instance
const api = axios.create({
  baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000", // fixed base URL
  withCredentials: false,
});

export default function useAxios() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);

  const request = useCallback(async (config) => {
    setLoading(true);
    setError(null);
    setStatus(null);

    try {
      const res = await api(config);
      setData(res.data);
      setStatus(res.status);
      setLoading(false);
      return res.data;
    } catch (err) {
      setError(err);
      setLoading(false);
      throw err;
    }
  }, []);

  const get = useCallback((url, cfg = {}) => request({ method: "GET", url, ...cfg }), [request]);
  const post = useCallback((url, body, cfg = {}) => request({ method: "POST", url, data: body, ...cfg }), [request]);
  const put = useCallback((url, body, cfg = {}) => request({ method: "PUT", url, data: body, ...cfg }), [request]);
  const del = useCallback((url, cfg = {}) => request({ method: "DELETE", url, ...cfg }), [request]);

  return {
    data,
    loading,
    error,
    status,
    get,
    post,
    put,
    del,
  };
}



