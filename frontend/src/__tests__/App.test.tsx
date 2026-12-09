import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../App";

describe("App 4 durum ve erişilebilirlik kontrolleri", () => {
  it("yükleniyor durumunu gösterir", () => {
    render(<App initialState="loading" autoFetchHealth={false} />);
    expect(screen.getByText(/Sistem durumu kontrol ediliyor/i)).toBeInTheDocument();
  });

  it("boş durumu gösterir", () => {
    render(<App initialState="empty" autoFetchHealth={false} />);
    expect(screen.getByText(/Henüz aktif simülasyon verisi yok/i)).toBeInTheDocument();
  });

  it("hata durumunu role=alert ile gösterir", () => {
    render(<App initialState="error" autoFetchHealth={false} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/şema doğrulamasından geçemedi/i);
  });

  it("hazır durumunda renk + ikon + metin etiketlerini ve tema geçişini sunar", () => {
    render(<App initialState="ready" autoFetchHealth={false} />);
    expect(screen.getByText("Müsait")).toBeInTheDocument();
    expect(screen.getByText("Dolu")).toBeInTheDocument();
    expect(screen.getByText("Arızalı")).toBeInTheDocument();

    const themeBtn = screen.getByRole("button", { name: /Koyu temaya geç/i });
    fireEvent.click(themeBtn);
    expect(screen.getByRole("button", { name: /Açık temaya geç/i })).toBeInTheDocument();
  });
});
