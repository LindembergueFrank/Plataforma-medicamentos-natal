package br.com.vianux.medicamentos;

import java.nio.file.Path;

/** Adaptador da aplicação web. Devolve ID e distância por linha para o controlador. */
public final class ConsultaCatalogo {
    public static void main(String[] args) throws Exception {
        var busca = new BuscaMedicamentos(CatalogoCsv.ler(Path.of(args[0])));
        for (var item : busca.buscar(args[1], 2, args[2], args[3])) {
            System.out.println(item.medicamento().id() + "\t" + item.distancia());
        }
    }
}
